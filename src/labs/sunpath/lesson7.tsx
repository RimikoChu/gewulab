// 昼夜长短和正午太阳高度 · 第 7 课 太阳一天的路：在上海让太阳走完夏至、冬至、春秋分这三天，读日出方位、日出日落时刻、正午高度；
// 停在 9 时读太阳高度；画出杆影端点一天的轨迹。镜头从广场北侧偏高处往南看，天空占画面上半，立杆在下部正中。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useTween } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { SunLight } from './light'
import { NARRATION } from './narration'
import { Big, Fin, H2, Rows, textTag, valTag } from './parts'
import { TERM, altitudeAt, azimuthRise, clock, dayLength, declination, dms, hm, noonAltitude, sunVector, sunrise, sunset } from './physics'
import { C, DOME, Horizon, SunArc, SunBall, Trail, onDome, sunAt, tipAt } from './sky'
import { VOICE } from './voice'
import { SPOT, type Want } from './world'

type Day = 'summer' | 'equinox' | 'winter'
const DAYS: Day[] = ['summer', 'equinox', 'winter']
const DAY_NAME: Record<Day, string> = { summer: '夏至', equinox: '春秋分', winter: '冬至' }
const DEC: Record<Day, number> = { summer: declination(TERM.summer), equinox: 0, winter: declination(TERM.winter) }
const COLOR: Record<Day, string> = { summer: '#ff8a4a', equinox: '#ffd24a', winter: '#8fb8ff' }
const LAT = 31
const riseText = (d: Day) => { const a = azimuthRise(LAT, DEC[d]); return Math.abs(a) < 0.05 ? '正东' : `东偏${a > 0 ? '北' : '南'} ${Math.abs(a).toFixed(1)}°` }
const CARD = ['春分', '夏至', '秋分', '冬至'], RIGHT = 3
const TASKS: Task[] = [
  { id: 'summer', text: '夏至：让太阳走一天，读日出方位、时刻和正午高度', note: '东偏北 27.6° 升起，5:00 日出，正午 82°26′，19:00 日落' },
  { id: 'winter', text: '换成冬至，再走一天', note: '东偏南 27.6° 升起，7:00 日出，正午 35°34′，17:00 日落' },
  { id: 'nine', text: '两天都停在 9 时，读太阳高度', note: `夏至 9 时约 ${altitudeAt(LAT, DEC.summer, 9).toFixed(1)}°，冬至约 ${altitudeAt(LAT, DEC.winter, 9).toFixed(1)}°` },
  { id: 'trail', text: '画出三个节气的杆影轨迹，认出哪一条是直线', note: '春秋分那天，杆影的端点走的是一条直线' },
  { id: 'card', text: '一张记录卡：日出东南、正午影长 2.80 m、昼长 9 小时 59 分。是哪个节气？', note: '冬至：日出东南、正午影子最长、昼最短' },
]

export default function Lesson7() {
  const [day, setDay] = useState<Day>('equinox')
  const [walked, setWalked] = useState<Day[]>([])
  const [nine, setNine] = useState<Day[]>([])
  const [trails, setTrails] = useState<Day[]>([])
  const [mode, setMode] = useState<'walk' | 'trail' | 'nine' | null>(null)
  const [pick, setPick] = useState<number | null>(null)
  const Hr = useTween(10, 2.6)                                 // 现在几点（地方时）
  const T = useTasks('gewu:sunpath:7', TASKS)
  const dec = DEC[day], rise = sunrise(LAT, dec), set = sunset(LAT, dec)
  const busy = Hr.moving
  const judge = (w: Day[], n: Day[], t: Day[], p: number | null) => T.check(id => {
    if (id === 'summer') return w.includes('summer')
    if (id === 'winter') return w.includes('winter')
    if (id === 'nine') return n.includes('summer') && n.includes('winter')
    if (id === 'trail') return DAYS.every(d => t.includes(d))
    return p === RIGHT
  })
  const walk = () => { if (busy) return; setMode('walk'); Hr.set(rise); Hr.to(set, () => { const w = walked.includes(day) ? walked : [...walked, day]; setWalked(w); setMode(null); judge(w, nine, trails, pick); Hr.to(12, undefined, 14) }) }
  const at9 = () => { if (busy) return; setMode('nine'); Hr.set(rise); Hr.to(9, () => { const n = nine.includes(day) ? nine : [...nine, day]; setNine(n); judge(walked, n, trails, pick) }) }
  const trail = () => { if (busy) return; setMode('trail'); Hr.set(rise); Hr.to(set, () => { const t = trails.includes(day) ? trails : [...trails, day]; setTrails(t); setMode(null); judge(walked, nine, t, pick); Hr.to(12, undefined, 14) }) }
  const choose = (k: number) => { if (pick === RIGHT) return; setPick(k); if (k === RIGHT) judge(walked, nine, trails, k) }
  const pickDay = (d: Day) => { if (busy) return; setDay(d); setMode(null); Hr.set(12) }
  const resetAll = () => { setDay('equinox'); setWalked([]); setNine([]); setTrails([]); setMode(null); setPick(null); Hr.set(10); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'day' | 'walk' | 'nine' | 'trail' | 'card' | null; want?: Day } = (() => {
    if (!task) return { hint: '都做完了。换节气再走一走，比一比三条弧。', next: null }
    if (busy && mode === null) return { hint: '太阳回到正午…', next: null }
    if (busy) return { hint: mode === 'trail' ? '太阳走，杆影跟着转，影子的端点一点一点留在地上…' : mode === 'nine' ? '从日出走到上午 9 时…' : '太阳从东边升起，绕过南边的天空…', next: null }
    const go = (d: Day) => day !== d ? { hint: `换成${DAY_NAME[d]}`, next: 'day' as const, want: d } : null
    if (task.id === 'summer') return go('summer') ?? { hint: '在上海，让太阳走完夏至这一天', next: 'walk' }
    if (task.id === 'winter') {
      if (!nine.includes('summer')) return { hint: '夏至的弧又高又长。停在上午 9 时，读一读太阳高度', next: 'nine' }
      if (!trails.includes('summer')) return { hint: '影子跟着太阳转。画出夏至这一天杆影端点的轨迹', next: 'trail' }
      return go('winter') ?? { hint: '换成冬至了。让太阳走完这一天', next: 'walk' }
    }
    if (task.id === 'nine') return go('winter') ?? { hint: '冬至也停在 9 时，读太阳高度', next: 'nine' }
    if (task.id === 'trail') {
      if (!trails.includes('winter')) return go('winter') ?? { hint: '画出冬至这一天杆影端点的轨迹', next: 'trail' }
      if (!walked.includes('equinox')) return go('equinox') ?? { hint: '春秋分这天呢？让太阳走一天', next: 'walk' }
      return go('equinox') ?? { hint: '画出春秋分这一天杆影端点的轨迹', next: 'trail' }
    }
    return { hint: pick !== null && pick !== RIGHT ? '再想想：日出偏南，说明直射点在南半球' : '看面板上的记录卡，判断是哪个节气', next: 'card' }
  })()

  // 场景
  const h = Hr.v, up = altitudeAt(LAT, dec, h) > 0
  const sunP = sunAt(LAT, dec, h)
  const trailPts = (d: Day, to: number) => { const o: [number, number, number][] = []; for (let t = sunrise(LAT, DEC[d]); t <= to; t += 0.25) { const p = tipAt(LAT, DEC[d], t); if (p) o.push(p) } return o }
  const riseP = onDome(sunVector(LAT, dec, rise)), setP = onDome(sunVector(LAT, dec, set))
  const noonP = sunAt(LAT, dec, 12)
  const seenDay = walked.includes(day) || nine.includes(day) || trails.includes(day)
  const labels: Label[] = [
    textTag('E', [C[0] + DOME + 1.2, 0.6, C[2]], '东'), textTag('S', [C[0], 0.6, C[2] + DOME + 1.2], '南'), textTag('W', [C[0] - DOME - 1.2, 0.6, C[2]], '西'), textTag('N', [C[0], 0.6, C[2] - DOME + 2.5], '北'),
    valTag('rise', [riseP[0], riseP[1] + 1.2, riseP[2]], `日出 ${clock(rise)}`, riseText(day), false, seenDay, 0.5),
    valTag('set', [setP[0], setP[1] + 1.2, setP[2]], `日落 ${clock(set)}`, riseText(day).replace('东', '西'), false, seenDay, 0.5),
    valTag('noon', [noonP[0], noonP[1] + 1.4, noonP[2]], '正午太阳高度', dms(noonAltitude(LAT, dec)), true, seenDay && mode !== 'nine', 0.5),
    valTag('now', [sunP[0], sunP[1] + 1.4, sunP[2]], `${clock(h)} · 太阳高度`, `${altitudeAt(LAT, dec, h).toFixed(1)}°`, true, mode === 'nine' && !busy, 0.5),
  ]
  const rows = DAYS.filter(d => walked.includes(d)).map(d => [DAY_NAME[d], riseText(d), `${clock(sunrise(LAT, DEC[d]))}–${clock(sunset(LAT, DEC[d]))}`, dms(noonAltitude(LAT, DEC[d])), nine.includes(d) ? `${altitudeAt(LAT, DEC[d], 9).toFixed(1)}°` : '—'])
  return (
    <LabShell narration={voiced(NARRATION['7'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="太阳"
      autoStep={() => { if (next === 'card') { choose(RIGHT); return true } return false }}
      stage={<LabStage<Want> labels={labels} target={SPOT.sky.target} span={SPOT.sky.span} view={SPOT.sky.view} sun={0} env={0.4} fog={[160, 1000]} world={{}}>
        <SunLight dir={sunVector(LAT, dec, up ? h : 12)} at={[C[0], 0, C[2] - 2]} size={14} far={200} intensity={up ? 5.2 : 0} />
        <Horizon />
        {DAYS.filter(d => d !== day && walked.includes(d)).map(d => <SunArc key={d} lat={LAT} dec={DEC[d]} from={sunrise(LAT, DEC[d])} to={sunset(LAT, DEC[d])} color={COLOR[d]} w={0.05} opacity={0.4} ticks={false} />)}
        <SunArc lat={LAT} dec={dec} from={rise} to={set} color={COLOR[day]} w={0.035} opacity={0.35} ticks={false} />
        {(seenDay || busy) && <SunArc lat={LAT} dec={dec} from={rise} to={busy ? h : set} color={COLOR[day]} w={0.08} />}
        {up && <SunBall at={sunP} />}
        {DAYS.filter(d => trails.includes(d) && !(mode === 'trail' && d === day)).map(d => <Trail key={d} pts={trailPts(d, sunset(LAT, DEC[d]))} color={COLOR[d]} />)}
        {mode === 'trail' && <Trail pts={trailPts(day, h)} color={COLOR[day]} />}
      </LabStage>}
      lesson={<LessonBlock no="7" title="太阳一天的路" concept="夏半年日出东北，冬半年日出东南" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>太阳直射点在北半球时，全球（极昼极夜地区除外）日出东北、日落西北；直射点在南半球时，日出东南、日落西南；春分、秋分日正东升起、正西落下。</p>
          <p className="mt-2">北回归线以北的地方，正午太阳在正南方。一天中太阳高度先升后降，正午最大。杆的影子总是背着太阳，所以影子的朝向和太阳的方位相反。</p>
          <p className="mt-2 text-[13.5px] text-white/65">日出方位和 9 时的太阳高度是按球面天文的公式算出来的，只取结果。</p>
        </>} />}
      finale={T.finale && <Fin kicker="三个节气的弧都走过了" big="夏半年从东北升、西北落，冬半年从东南升、西南落" small="夏半年弧高昼长，冬半年弧低昼短；春分、秋分正东升、正西落。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`上海（取 31°N）· ${DAY_NAME[day]} · ${clock(h)}`} value={up ? `${altitudeAt(LAT, dec, h).toFixed(1)}°` : '在地平线下'} sub="这一刻的太阳高度" />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="日出方位" value={riseText(day)} unit={`日出 ${clock(rise)}`} />
            <ParamTile symbol="昼长" value={hm(dayLength(LAT, dec)).replace(' 小时 ', ':').replace(' 分', '')} unit={hm(dayLength(LAT, dec))} />
            <ParamTile symbol="正午" value={dms(noonAltitude(LAT, dec))} unit="正午太阳高度" />
          </div>
          {rows.length > 0 && <><H2>走过的日子</H2><Rows head={['节气', '日出方位', '日出–日落', '正午', '9 时']} rows={rows} hi={DAYS.filter(d => walked.includes(d)).indexOf(day)} /></>}
          {T.done.trail && !T.done.card && <div className="mt-3 rounded-xl bg-white/8 p-3">
            <p className="text-[14px] leading-snug">记录卡：日出在东南方，正午立杆的影长 2.80 m，昼长 9 小时 59 分。这是哪个节气？</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">{CARD.map((o, k) => <button key={k} onClick={() => choose(k)} className={cn('h-10 rounded-lg text-[14px]', pick === k ? (k === RIGHT ? 'bg-[#35c7b3] font-semibold text-[#06231f]' : 'bg-[#ff6b6b]/30') : 'bg-white/10 hover:bg-white/18')}>{o}</button>)}</div>
          </div>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'walk'} onClick={walk} disabled={busy}>让太阳走一天</LabButton>
        <LabButton pulse={next === 'nine'} onClick={at9} disabled={busy}>停在 9 时</LabButton>
        <LabButton pulse={next === 'trail'} onClick={trail} disabled={busy}>画出杆影的轨迹</LabButton>
      </>}
      extras={
        <Control label="节气">
          <Segmented label="节气" pulse={next === 'day'} want={want ?? null} value={day} disabled={busy} onChange={v => pickDay(v as Day)} options={DAYS.map(d => ({ value: d, label: DAY_NAME[d] }))} />
        </Control>
      }
    />
  )
}
