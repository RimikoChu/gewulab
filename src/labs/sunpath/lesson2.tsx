// 昼夜长短和正午太阳高度 · 第 2 课 昼弧有多长：晨昏圈把一条纬线圈切成两段，亮的是昼弧、暗的是夜弧。
// 量出昼弧，除以 15° 就是昼长；日出、日落的地方时关于 12 时对称。换节气、换纬线再量；让地球转一圈，看上海的小旗过日出、日落两点。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { GLOBE, globePoint, noonLon, riseLon, setLon } from './globe'
import { useDays, useTween, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Big, Fin, H2, Rows, nameTag, valTag } from './parts'
import { TERM, TERM_NAME, TILT, clock, dayArc, dayLength, declination, hm, latText, sunrise, sunset, type TermKey } from './physics'
import { VOICE } from './voice'
import { NEAR, SPOT, type Want } from './world'

type LatKey = 'eq' | 'sh' | 'pc'
const LATS: Record<LatKey, { lat: number; name: string }> = { eq: { lat: 0, name: '赤道' }, sh: { lat: 31, name: '31°N' }, pc: { lat: 90 - TILT, name: '北极圈' } }
const NEXT: Record<TermKey, TermKey> = { summer: 'autumn', autumn: 'winter', winter: 'spring', spring: 'summer' }
const SH_LON = 121.5   // 上海的经度（只用来插小旗）
const TASKS: Task[] = [
  { id: 'summer', text: '夏至，31°N：量昼弧，算昼长和日出日落；让地球转一圈', note: '昼弧约 210°，昼长 14 小时 01 分，5:00 日出、19:00 日落' },
  { id: 'autumn', text: '换到秋分，再量', note: '昼弧 180°，昼长 12 小时；春分也一样' },
  { id: 'winter', text: '换到冬至，再量；比一比它和夏至的夜长', note: '昼长 9 小时 59 分，正好等于夏至的夜长' },
  { id: 'lines', text: '换赤道、北极圈再量；回到夏至量北极圈', note: '赤道全年 12 小时；北极圈冬至昼弧 0°，夏至 360°' },
]
interface Rec { lat: LatKey; term: TermKey }

export default function Lesson2() {
  const D = useDays(TERM.summer, 70)
  const [term, setTerm] = useState<TermKey>('summer')
  const [lat, setLat] = useState<LatKey>('eq')
  const [recs, setRecs] = useState<Rec[]>([])
  const [spun, setSpun] = useState(false)
  const sweep = useTween(0, 0.8), turn = useTween(0, 60)    // 量昼弧：亮弧走一遍；转一圈：0–360°
  const T = useTasks('gewu:sunpath:2', TASKS)
  const N = wrapN(D.N), dec = declination(N), L = LATS[lat].lat
  const busy = D.moving || sweep.moving || turn.moving
  const measured = recs.some(r => r.lat === lat && r.term === term) && !D.moving
  const judge = (rs: Rec[], s: boolean) => T.check(id => {
    const has = (l: LatKey, t: TermKey) => rs.some(r => r.lat === l && r.term === t)
    if (id === 'summer') return has('sh', 'summer') && s
    if (id === 'autumn') return has('sh', 'autumn') || has('sh', 'spring')
    if (id === 'winter') return has('sh', 'winter')
    return rs.some(r => r.lat === 'eq') && has('pc', 'winter') && has('pc', 'summer')
  })
  const measure = () => {
    if (busy || measured) return
    sweep.set(0); sweep.to(1, () => { const rs = [...recs, { lat, term }]; setRecs(rs); judge(rs, spun) })
  }
  const step = () => { if (busy) return; const t = NEXT[term]; setTerm(t); sweep.set(0); D.goTo(D.N + (((TERM[t] - D.N) % 365) + 365) % 365) }
  const spin = () => { if (busy || !measured) return; turn.set(0); turn.to(360, () => { setSpun(true); judge(recs, true) }) }
  const resetAll = () => { D.set(TERM.summer); setTerm('summer'); setLat('eq'); setRecs([]); setSpun(false); sweep.set(0); turn.set(0); T.reset() }

  const task = T.current
  const has = (l: LatKey, t: TermKey) => recs.some(r => r.lat === l && r.term === t)
  const { hint, next, want }: { hint: string; next: 'lat' | 'measure' | 'spin' | 'term' | null; want?: LatKey } = (() => {
    if (!task) return { hint: '都做完了。换别的纬线和节气，看昼弧怎样变。', next: null }
    if (busy) return { hint: turn.moving ? '地球自西向东转，小旗跟着走…' : sweep.moving ? '沿着这条纬线，从日出量到日落…' : '换节气，地轴跟着转…', next: null }
    if (task.id === 'summer') {
      if (lat !== 'sh') return { hint: '先选 31°N 这条纬线（上海在这条线上）', next: 'lat', want: 'sh' }
      if (!has('sh', 'summer')) return { hint: '今天是夏至。量一量 31°N 的昼弧有多长', next: 'measure' }
      return { hint: '每 15° 是一小时。让地球转一圈，看小旗什么时候过日出、日落', next: 'spin' }
    }
    if (task.id === 'autumn' || task.id === 'winter') {
      if (lat !== 'sh') return { hint: '回到 31°N 这条纬线', next: 'lat', want: 'sh' }
      if (term !== task.id) return { hint: task.id === 'autumn' ? '换到下一个节气：秋分' : '换到下一个节气：冬至', next: 'term' }
      return { hint: task.id === 'autumn' ? '秋分了，晨昏圈过两极。再量一次昼弧' : '冬至了，北半球的纬线亮得少。再量一次昼弧', next: 'measure' }
    }
    if (!recs.some(r => r.lat === 'eq')) return lat !== 'eq' ? { hint: '换一条纬线：选赤道', next: 'lat', want: 'eq' } : { hint: '量一量赤道的昼弧', next: 'measure' }
    if (!has('pc', 'winter')) return lat !== 'pc' ? { hint: '再换北极圈这条纬线', next: 'lat', want: 'pc' } : { hint: '量一量冬至这天北极圈的昼弧', next: 'measure' }
    if (term !== 'summer') return { hint: '北极圈冬至一点亮的都没有。换节气，一直换回夏至', next: 'term' }
    return { hint: '回到夏至了。再量一次北极圈的昼弧', next: 'measure' }
  })()

  const arc = dayArc(L, dec), len = dayLength(L, dec), show = measured && !sweep.moving
  const base = noonLon(N) - SH_LON, spinNow = base + turn.v
  const shTime = ((12 + turn.v / 15) % 24 + 24) % 24
  const nl = noonLon(N)
  const labels: Label[] = [
    valTag('rise', globePoint(N, L, riseLon(N, L), 1.06), '日出', clock(sunrise(L, dec)), false, show && arc > 0 && arc < 360, 1),
    valTag('set', globePoint(N, L, setLon(N, L), 1.06), '日落', clock(sunset(L, dec)), false, show && arc > 0 && arc < 360, 0),
    valTag('arc', globePoint(N, L, nl, 1.08), '昼弧', `${arc.toFixed(1)}°`, true, show, 0.5),
    valTag('flag', globePoint(N, 31, SH_LON + spinNow, 1.18), '上海地方时', clock(shTime), false, turn.moving || (spun && lat === 'sh'), 0),
    nameTag('ring', [GLOBE.x, GLOBE.y + GLOBE.r + 0.32, GLOBE.z], '晨昏圈'),
  ]
  const rows = recs.map(r => { const l = LATS[r.lat].lat, d = declination(TERM[r.term]); return [`${LATS[r.lat].name} · ${TERM_NAME[r.term]}`, `${dayArc(l, d).toFixed(1)}°`, hm(dayLength(l, d)), dayArc(l, d) > 0 && dayArc(l, d) < 360 ? `${clock(sunrise(l, d))}–${clock(sunset(l, d))}` : dayArc(l, d) >= 360 ? '不落' : '不出'] })
  return (
    <LabShell narration={voiced(NARRATION['2'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="地球仪"
      stage={<LabStage<Want> labels={labels} target={SPOT.globeTop.target} span={SPOT.globeTop.span} view={SPOT.globeTop.view} {...NEAR}
        world={{ globe: { N, lat: L, sweep: sweep.moving ? sweep.v : 0, spin: spinNow, flag: { lat: 31, lon: SH_LON } } }}>{null}</LabStage>}
      lesson={<LessonBlock no="2" title="昼弧有多长" concept="昼弧除以 15°，就是昼长" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>晨昏线（圈）是昼半球和夜半球的分界线。一条纬线圈上，位于昼半球的部分叫昼弧，位于夜半球的部分叫夜弧。</p>
          <p className="mt-2">地球自转每小时转 15°，所以昼长 = 昼弧 ÷ 15°。上午和下午关于正午对称：日出时刻 = 12 时 − 昼长的一半，日落时刻 = 12 时 + 昼长的一半（地方时）。</p>
          <p className="mt-2">晨昏线总是平分赤道，所以赤道上全年昼夜等长。</p>
          <p className="mt-2 text-[13.5px] text-white/65">这里没有计大气折射：实际看到的日出要早几分钟，日落晚几分钟。</p>
        </>} />}
      finale={T.finale && <Fin kicker="四条纬线都量过了" big="昼弧比夜弧长，就昼长夜短" small="昼长等于昼弧除以 15°；日出、日落的时刻关于正午 12 时对称。赤道上全年昼夜等长。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`${LATS[lat].name} · ${TERM_NAME[term]} · 昼长`} value={show ? hm(len) : '—'} sub={show ? `${arc.toFixed(1)}° ÷ 15° = ${len.toFixed(2)} 小时` : '昼长 = 昼弧 ÷ 15°'} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="昼弧" value={show ? `${Math.round(arc)}°` : '—'} unit={show ? `夜弧 ${Math.round(360 - arc)}°` : '量了才知道'} />
            <ParamTile symbol="日出" value={show ? (arc <= 0 ? '—' : arc >= 360 ? '—' : clock(sunrise(L, dec))) : '—'} unit="地方时" />
            <ParamTile symbol="日落" value={show ? (arc <= 0 ? '—' : arc >= 360 ? '—' : clock(sunset(L, dec))) : '—'} unit="地方时" />
          </div>
          <p className="mt-3 text-[13px] text-white/60">{TERM_NAME[term]}这天直射点在 {latText(dec)}</p>
          {rows.length > 0 && <><H2>量过的纬线</H2><Rows head={['纬线 · 节气', '昼弧', '昼长', '日出–日落']} rows={rows} hi={rows.length - 1} /></>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'measure'} onClick={measure} disabled={busy || measured}>量昼弧</LabButton>
        <LabButton pulse={next === 'term'} onClick={step} disabled={busy}>换到下一个节气</LabButton>
        <LabButton pulse={next === 'spin'} onClick={spin} disabled={busy || !measured}>让地球转一圈</LabButton>
      </>}
      extras={
        <Control label="纬线">
          <Segmented label="纬线" pulse={next === 'lat'} want={want ?? null} value={lat} disabled={busy} onChange={v => { setLat(v as LatKey); sweep.set(0) }} options={(Object.keys(LATS) as LatKey[]).map(k => ({ value: k, label: LATS[k].name }))} />
        </Control>
      }
    />
  )
}
