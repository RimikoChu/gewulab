// 卫星定位 · 第 5 课 卫星在哪儿：静止、倾斜同步、中圆三种轨道各转一天，看星下点在地图上画出什么；按开普勒第三定律算出中圆轨道的周期；最后点亮整个星座。
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene5 from './scene5'
import { useRun } from './anim'
import { LESSONS, goLesson } from './lessons'
import { CONSTELLATION, GEO_R, constellation, MEO_R, ORBITS, SIDEREAL, elevationGEO, groundTrack, orbitSpeed, periodOf, westShift, type OrbitKey } from './physics'
import { km } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'geo', text: '静止轨道转一天：看星下点怎么动', note: '星下点不动；周期 23 时 56 分 4 秒，速度 3.07 km/s。它在赤道上空，和脚下的地面转得一样快' },
  { id: 'igso', text: '倾斜同步轨道转一天', note: '星下点画出一个“8”字，北到北纬 55°、南到南纬 55°' },
  { id: 'calc', text: '中圆轨道：按比例算出周期', note: '86164 s × (27899 ÷ 42164)^1.5 = 46376 s，约 12.88 小时' },
  { id: 'meo', text: '中圆轨道转一天', note: '转了将近两圈，每圈星下点往西挪约 194°；速度 3.78 km/s' },
  { id: 'all', text: '点亮整个星座', note: '24 + 3 + 3 = 30 颗' },
]
const KEYS = Object.keys(ORBITS) as OrbitKey[]
const MW = 288, MH = 144
const mxy = (lat: number, lon: number) => [(lon + 180) / 360 * MW, (90 - lat) / 180 * MH]
/** 面板里的世界地图：星下点从 0 到 t 秒的轨迹（跨过 ±180° 时断开），点亮星座时是 30 颗卫星的星下点 */
function MapCard({ kind, t, all }: { kind: OrbitKey; t: number; all: boolean }) {
  const o = ORBITS[kind].orbit
  const path = useMemo(() => {
    let d = '', prev: number | null = null
    const n = Math.max(2, Math.round(t / 300))
    for (let k = 0; k <= n; k++) { const g = groundTrack(o, t * k / n), [x, y] = mxy(g.lat, g.lon); d += `${prev === null || Math.abs(g.lon - prev) > 180 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `; prev = g.lon }
    return d
  }, [o, t])
  const now = groundTrack(o, t), [cx, cy] = mxy(now.lat, now.lon)
  const fleet = useMemo(() => constellation(), [])
  return (
    <svg viewBox={`0 0 ${MW} ${MH}`} className="mt-1 w-full rounded-lg">
      <image href="/assets/tex/earth_day.jpg" width={MW} height={MH} preserveAspectRatio="none" />
      <line x1={0} y1={MH / 2} x2={MW} y2={MH / 2} stroke="rgba(255,255,255,0.5)" strokeWidth={0.6} />
      {[55, -55].map(l => <line key={l} x1={0} y1={mxy(l, 0)[1]} x2={MW} y2={mxy(l, 0)[1]} stroke="#ff9fb6" strokeWidth={0.6} strokeDasharray="3 3" opacity={0.8} />)}
      {!all && <path d={path} fill="none" stroke={ORBITS[kind].color} strokeWidth={1.6} />}
      {!all && <circle cx={cx} cy={cy} r={3.2} fill="#ffffff" stroke={ORBITS[kind].color} strokeWidth={1.4} />}
      {all && fleet.map((f, i) => { const g = groundTrack(f.orbit, t), [x, y] = mxy(g.lat, g.lon); return <circle key={i} cx={x} cy={y} r={2.4} fill={ORBITS[f.kind].color} /> })}
    </svg>
  )
}
const hms = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.round(s % 60); return `${h} 时 ${m} 分 ${x} 秒` }

export default function Lesson5() {
  const [kind, setKind] = useState<OrbitKey>('geo')
  const [calc, setCalc] = useState(false)
  const [all, setAll] = useState(false)
  const day = useRun()
  const T = useTasks('gewu:gnss:5', TASKS)
  // 直接拖卫星：沿轨道拖到哪儿，时间就走到哪儿；拖满一天和按“转一天”一样算数
  const [dragging, setDragging] = useState(false)
  const scrub = (sec: number) => { if (day.busy || (kind === 'meo' && !calc)) return; day.reset(sec / SIDEREAL) }
  const t = day.p * SIDEREAL
  const pick = (k: OrbitKey) => { setKind(k); setAll(false); day.reset() }
  const spinDay = () => { if (day.busy) return; setAll(false); day.run(9) }
  const doCalc = () => { setCalc(true); T.check(id => id === 'calc') }
  const light = () => { if (day.busy) return; setAll(true); day.run(9); T.check(id => id === 'all') }
  useEffect(() => { if (day.done && !all && (kind !== 'meo' || calc)) T.check(id => id === kind) }, [day.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setKind('geo'); setCalc(false); setAll(false); day.reset(); T.reset() }

  const task = T.current, want: OrbitKey | null = task && task.id !== 'all' ? (task.id === 'calc' ? 'meo' : task.id as OrbitKey) : null
  const { hint, next }: { hint: string; next: 'pick' | 'day' | 'calc' | 'all' | null } = (() => {
    if (!task) return { hint: '都做完了。中圆轨道的卫星跑遍全球，静止和倾斜同步的守在亚洲上空。', next: null }
    if (day.busy) return { hint: '地球在自转，卫星在转…', next: null }
    if (dragging) return { hint: `第 ${(day.p * SIDEREAL / 3600).toFixed(1)} 小时：拖着卫星走，星下点跟着在地图上画线`, next: null }
    if (task.id === 'all') return { hint: '点亮整个星座', next: 'all' }
    if (want && kind !== want) return { hint: `换成${ORBITS[want].name}轨道`, next: 'pick' }
    if (task.id === 'calc') return { hint: '先按比例算出中圆轨道的周期', next: 'calc' }
    return { hint: '让卫星转一天，看星下点画出什么', next: 'day' }
  })()

  const o = ORBITS[kind].orbit, T5 = periodOf(o), v = orbitSpeed(o.r, T5), g = groundTrack(o, t)
  return (
    <LabShell narration={voiced(NARRATION['5'], VOICE)} title="卫星定位" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="时间（也可以按住卫星沿轨道拖）"
      stage={<Scene5 kind={kind} t={t} all={all} busy={day.busy} dragging={dragging} onScrub={scrub} onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)} />}
      lesson={<LessonBlock no="5" title="卫星在哪儿" concept="轨道越高转得越慢，星下点跟着地球自转挪" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>开普勒第三定律：绕同一个中心天体的卫星，r³/T² 相同。所以 T = T₀ (r / r₀)^(3/2)，由轨道半径就能算出周期；速度 v = 2πr / T。</p>
          <p className="mt-2">地球自西向东自转，转一圈是 23 时 56 分 4 秒（恒星日），比一天短 4 分钟。卫星转一圈回来，脚下的地面已经转过去一截，所以中圆轨道卫星的星下点一圈圈往西挪。</p>
          <p className="mt-2">静止卫星的周期等于地球自转的周期，只能在赤道上空。我国在北半球中纬度，静止卫星总在偏南的天上；倾斜同步轨道的卫星能转到头顶附近。</p>
          <p className="mt-2">北斗三号的星座由 24 颗中圆地球轨道卫星、3 颗地球静止轨道卫星和 3 颗倾斜地球同步轨道卫星组成。</p>
          <p className="mt-3 text-[13.5px] text-white/65">画面里轨道的大小压缩了，卫星画大了，转动加快了，都是示意；面板上的数是真实的。星座里各颗卫星的排布是示意的。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三种轨道都转过了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">卫星的周期由轨道半径决定，知道了轨道，任何时刻卫星在哪儿都算得出来</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">中圆轨道的卫星跑遍全球，静止和倾斜同步轨道的卫星一直守在亚洲和太平洋上空。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{all ? '北斗三号的星座' : `${ORBITS[kind].full}的周期`}</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{all ? `${CONSTELLATION.meo + CONSTELLATION.geo + CONSTELLATION.igso} 颗` : kind === 'meo' && !calc ? '？' : `${(T5 / 3600).toFixed(2)} h`}</div>
            {!all && (kind !== 'meo' || calc) && <p className="mt-1 text-[13px] text-white/55">{T5 > 80000 ? hms(SIDEREAL) : `${Math.round(T5).toLocaleString()} s`}</p>}
            {all && <p className="mt-1 text-[13px] text-white/55">中圆 {CONSTELLATION.meo} + 静止 {CONSTELLATION.geo} + 倾斜同步 {CONSTELLATION.igso}</p>}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="r" value={km(o.r, 0)} unit="km · 轨道半径" />
            <ParamTile symbol="v" value={kind === 'meo' && !calc ? '—' : v.toFixed(2)} unit="km/s" />
            <ParamTile symbol="i" value={`${o.inc}°`} unit="倾角" />
          </div>
          {kind === 'meo' && calc && <div className="hint-in mt-3 rounded-xl bg-white/6 px-3 py-3 font-formula text-[14.5px] italic leading-relaxed">
            <p className="font-sans text-[12px] not-italic text-white/50">开普勒第三定律，拿静止轨道作参考</p>
            <p>T = T₀ (r / r₀)^1.5</p>
            <p>= {SIDEREAL} s × ({km(MEO_R, 0)} ÷ {km(GEO_R, 0)})^1.5</p>
            <p className="text-[#7fe3d4]">= {Math.round(T5).toLocaleString()} s ≈ {(T5 / 3600).toFixed(2)} h</p>
            <p className="mt-1 font-sans text-[13px] not-italic text-white/70">每圈星下点往西挪 {westShift(T5).toFixed(0)}°</p>
          </div>}
          <h2 className="mt-4 text-[12.5px] text-white/55">展开的世界地图：星下点的轨迹</h2>
          <MapCard kind={kind} t={t} all={all} />
          <h2 className="mt-3 text-[12.5px] text-white/55">星下点</h2>
          <div className="mt-1 flex items-baseline justify-between rounded-xl bg-white/6 px-3 py-2.5 tabular-nums">
            <span className="text-[16px] font-semibold">{all ? '—' : `${g.lat > -0.05 ? '北纬' : '南纬'} ${Math.abs(g.lat).toFixed(1)}°，${g.lon >= 0 ? '东经' : '西经'} ${Math.abs(g.lon).toFixed(1)}°`}</span>
            <span className="text-[12.5px] text-white/55">第 {(t / 3600).toFixed(1)} 小时</span>
          </div>
          {kind === 'geo' && <p className="mt-3 text-[13px] leading-relaxed text-white/60">在北纬 40° 看同一经度上的静止卫星：在正南方、仰角约 {elevationGEO(40).toFixed(0)}° 的天上。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'day'} onClick={spinDay} disabled={day.busy || (kind === 'meo' && !calc)}>转一天</LabButton>
        <LabButton pulse={next === 'calc'} onClick={doCalc} disabled={kind !== 'meo' || calc}>算出周期</LabButton>
        <LabButton pulse={next === 'all'} onClick={light} disabled={day.busy || !T.done.meo}>点亮星座</LabButton>
      </>}
      extras={
        <Control label="轨道">
          <Segmented label="轨道" pulse={next === 'pick'} want={want} value={kind} onChange={k => pick(k as OrbitKey)} disabled={day.busy} options={KEYS.map(k => ({ value: k, label: ORBITS[k].name }))} />
        </Control>
      }
    />
  )
}
