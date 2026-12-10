// 卫星定位 · 第 4 课 手机的钟不准：先看手机里的石英晶振和机房里的原子钟；再到试验场用快了 1 μs 的钟量三个距离，三个圆围出小三角形，对钟后交于一点；
// 最后到太空里只用三颗星解（解到地下 39 km），加上第四颗星把钟差也解出来。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene4, { type Spot } from './scene4'
import { W } from './scene3'
import { useRun, ease } from './anim'
import { LESSONS, goLesson } from './lessons'
import { BEACONS, FIELD_BIAS, PHONE, SATS, SPACE_BIAS, SPOTS, circle2, dist2, dist3, locate4, pseudo, range, satRange, section, shrinkFix, toGeodetic, travelTime, type V2 } from './physics'
import { km, ms3, us2 } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'look', text: '掀开手机看它的钟，再看机房里的原子钟', note: '手机里是一颗小小的石英晶振；卫星和地面站用的是原子钟，准得多' },
  { id: 'field', text: '试验场：用快了 1 μs 的钟量三个距离', note: '5.30、5.30、13.30 km：三个圆都大了一圈，围出一个小三角形' },
  { id: 'sync', text: '对钟：三个圆一起缩，交于一点时停下', note: '交于 (4, 3) 时，钟差正好 1.00 μs' },
  { id: 'three', text: '太空：手机的钟快 0.1 ms，只用三颗星解', note: '位置偏了 41 km，还在地面以下 39 km：少算了一个未知数' },
  { id: 'four', text: '加上第四颗星，四个未知数一起解', note: '北纬 40.00°、东经 116.00°、海拔 50 m，钟差 0.100 ms' },
]
const TRUE_D = [5, 5, 13]
const SOL4 = locate4(SATS, [0, 1, 2, 3].map(i => pseudo(i)))

export default function Lesson4() {
  const [look, setLook] = useState(0)
  const [measured, setMeasured] = useState(false)
  const [solved3, setSolved3] = useState(false)
  const grow = useRun(), sync = useRun(), four = useRun()
  const T = useTasks('gewu:gnss:4', TASKS)
  // 自己动手对钟：拖滑块把钟往回拨（μs），三个圆跟着缩；拨到三个圆正好交于一点（1 μs 上下）松手才算对准，拨过头圆就够不着了
  const [dial, setDial] = useState<number | null>(null)
  const dialEnd = () => { if (dial !== null && Math.abs(dial - 1) <= 0.04) { setDial(null); sync.reset(1) } }
  const busy = grow.busy || sync.busy || four.busy
  const synced = sync.done, fourDone = four.done
  const lookNext = () => { const k = look + 1; setLook(k); if (k >= 2) T.check(id => id === 'look') }
  const measure = () => { if (busy) return; setMeasured(true); grow.run(3) }
  const doSync = () => { if (busy || !grow.done) return; setDial(null); sync.run(3.2) }
  const solve3 = () => { if (busy) return; setSolved3(true); T.check(id => id === 'three') }
  const add4 = () => { if (busy || !solved3) return; four.run(3.4) }
  useEffect(() => { if (grow.done && measured) T.check(id => id === 'field') }, [grow.done])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sync.done) T.check(id => id === 'sync') }, [sync.done])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (four.done) T.check(id => id === 'four') }, [four.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setDial(null); setLook(0); setMeasured(false); setSolved3(false); grow.reset(); sync.reset(); four.reset(); T.reset() }

  const phase = look < 2 ? 'look' : !synced ? 'field' : 'space'
  const spot: Spot = phase === 'look' ? 'crystal' : phase === 'field' ? (measured ? 'field' : 'clock') : (fourDone ? 'near' : 'space')
  const task = T.current
  const { hint, next }: { hint: string; next: 'b1' | 'b2' | 'b3' | null } = (() => {
    if (!task) return { hint: '都做完了。定位至少要四颗卫星：三个坐标加一个钟差。', next: null }
    if (phase === 'look') return look === 0 ? { hint: '掀开手机的背壳，看它的钟', next: 'b1' } : { hint: '再看机房里的原子钟', next: 'b1' }
    if (phase === 'field') {
      if (!measured) return { hint: '到试验场，用快了 1 μs 的钟量三个距离', next: 'b1' }
      if (grow.busy) return { hint: '三个圆在扩开…', next: null }
      if (sync.busy) return { hint: '三个圆一起缩…', next: null }
      if (dial !== null && dial > 0.02) return { hint: dial < 0.96 ? '圆还太大，三个交点围成一个小三角形：接着往回拨' : dial > 1.04 ? '拨过头了，三个圆碰不到一起：往回一点' : '三个圆正好交于一点：松手', next: null }
      return { hint: '三个圆不交于一点：对钟', next: 'b2' }
    }
    if (!solved3) return { hint: '到太空里：先只用三颗星解一次', next: 'b1' }
    if (four.busy) return { hint: '四个球面一起收缩…', next: null }
    return { hint: '解到地下去了：加上第四颗星', next: 'b3' }
  })()

  // 试验场：钟差还剩多少（km）
  const guessS = dial !== null ? dial * 1e-6 : FIELD_BIAS * ease(sync.p), left = range(FIELD_BIAS - guessS)
  const rings = TRUE_D.map(d => ({ r: (d + left) * Math.min(1, Math.max(0, (grow.p - 0.45) / 0.55)), band: left }))
  const near = (ps: V2[]) => ps.sort((a, b) => dist2(a, SPOTS[0]) - dist2(b, SPOTS[0]))[0]
  const tri = grow.done ? [[0, 1], [0, 2], [1, 2]].map(([a, b]) => near(circle2(BEACONS[a], rings[a].r, BEACONS[b], rings[b].r))).filter(Boolean) : []
  // 太空：现在假定的钟差（s）
  const g = SPACE_BIAS * ease(four.p)
  const nSats = four.busy || fourDone ? 4 : 3
  const radii = phase === 'space' ? [0, 1, 2, 3].slice(0, nSats).map(i => pseudo(i) - range(g)) : []
  const fixKm = solved3 ? shrinkFix(g) : null
  const sec = section(g)
  const geo = toGeodetic(SOL4.p)
  const screen = phase === 'field' || phase === 'space'
    ? { title: '钟差', rows: [{ k: '手机的钟', v: phase === 'field' ? (synced ? '已对准' : '快了 1 μs') : '快了 0.1 ms', red: !synced || phase === 'space' }, { k: '伪距（带钟差量出的距离）', v: phase === 'field' ? `${(TRUE_D[0] + left).toFixed(2)} km` : '多 29.98 km' }] }
    : { title: '时钟', big: '12:00', bigNote: '这个钟由一颗石英晶振驱动' }
  return (
    <LabShell narration={voiced(NARRATION['4'], VOICE)} title="卫星定位" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={phase === 'space' ? '解算' : phase === 'field' ? '试验场' : '看钟'}
      stage={<Scene4 spot={spot} open={look >= 1 ? 1 : 0} crystal={look >= 1} screen={screen} rings={phase === 'field' ? rings : []} tri={tri} guess={guessS > FIELD_BIAS + 1e-9 ? `拨过头了 ${us2(guessS - FIELD_BIAS)} μs` : `${us2(FIELD_BIAS - guessS)} μs`}
        radii={radii} fix={fixKm ? W(fixKm) : null} nSats={nSats} />}
      lesson={<LessonBlock no="4" title="手机的钟不准" concept="四个未知数，要四颗卫星" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>卫星上是原子钟，各卫星的钟由地面站统一校准；手机里只有一颗石英晶振，原子钟比它准得多。</p>
          <p className="mt-2"><b className="text-white">伪距</b>：带着钟差量出来的距离，还不是真的距离。手机的钟快了 δ，量到每颗卫星的距离都多出同一段 c·δ。</p>
          <p className="mt-2">把钟差也当成未知数：平面上 x、y、δ 三个未知数，要三个圆；空间里 x、y、z、δ 四个未知数，要四个球面：</p>
          <p className="my-2 text-center font-formula text-[15px] italic">√((x − xᵢ)² + (y − yᵢ)² + (z − zᵢ)²) + c·δ = ρᵢ</p>
          <p>手机并不需要带一台原子钟：多看一颗卫星，就把自己的钟差算出来了，顺带还得到了很准的时间。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">钟差解出来了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">定位至少要四颗卫星：三个坐标加一个钟差</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">钟差让量到每颗卫星的距离都多出同一段。把它也当成未知数，多用一颗卫星，就能和位置一起解出来。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {phase !== 'space' ? <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">手机的钟差</div>
              <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{phase === 'look' ? '?' : us2(guessS)}<span className="ml-1 text-[15px] font-medium text-white/55">{phase === 'look' ? '' : 'μs'}</span></div>
              {phase === 'field' && <p className="mt-1 text-[13px] text-white/55">{synced ? '三个圆交于 (4, 3)' : '假定的钟差：拖滑块往回拨，或按“对钟”'}</p>}
            </div>
            <h2 className="mt-5 text-[12.5px] text-white/55">三个伪距（km）</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {['A', 'B', 'C'].map((n, i) => <ParamTile key={n} symbol={<>ρ<sub>{n}</sub></>} value={measured && grow.done ? (TRUE_D[i] + range(FIELD_BIAS)).toFixed(2) : '—'} unit={`真实 ${TRUE_D[i].toFixed(2)}`} />)}
            </div>
            {tri.length === 3 && <>
              <h2 className="mt-4 text-[12.5px] text-white/55">两两的交点（靠近手机的那一个）</h2>
              <table className="mt-1 w-full text-[13.5px] tabular-nums"><tbody>{tri.map((p, i) => <tr key={i} className="border-t border-white/10"><td className="py-1.5 text-white/60">{['A 和 B', 'A 和 C', 'B 和 C'][i]}</td><td className="text-right">({p[0].toFixed(2)}, {p[1].toFixed(2)})</td></tr>)}</tbody></table>
            </>}
          </> : <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">{fourDone ? '四颗星解出' : solved3 ? '三颗星解出的点' : '手机的钟快了 0.1 ms'}</div>
              <div className="mt-1 text-[36px] leading-none font-bold tracking-tight tabular-nums">{fourDone ? `${geo.lat.toFixed(2)}°N ${geo.lon.toFixed(2)}°E` : solved3 && fixKm ? `地下 ${km(-sec.depth, 1)} km` : '—'}</div>
              {solved3 && !fourDone && fixKm && <p className="mt-1.5 text-[13.5px] text-[#ffb4a8]">离手机 {km(dist3(fixKm, PHONE), 1)} km</p>}
              {fourDone && <p className="mt-1.5 text-[13.5px] text-[#7fe3d4]">海拔 {(geo.h * 1000).toFixed(0)} m · 钟差 {ms3(travelTime(SOL4.bias))} ms</p>}
            </div>
            <h2 className="mt-5 text-[12.5px] text-white/55">伪距（km）= 真实距离 + 29.98</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[0, 1, 2, 3].map(i => <ParamTile key={i} symbol={<>ρ<sub>{i + 1}</sub></>} value={km(pseudo(i), 1)} unit={i < nSats ? `真实 ${km(satRange(i), 1)}` : '第 4 颗星'} />)}
            </div>
            {/* 手机脚下的剖面：横向 ±50 km，往下 50 km */}
            <div className="mt-4 rounded-xl bg-white/6 px-3 py-2">
              <div className="text-[12.5px] text-white/55">放大看手机脚下的剖面（示意）</div>
              <svg viewBox="-55 -12 110 66" className="mt-1 w-full">
                <defs><clipPath id="sec"><rect x={-55} y={-12} width={110} height={66} /></clipPath></defs>
                <rect x={-55} y={0} width={110} height={54} fill="#5a4a3a" opacity={0.55} />
                <line x1={-55} y1={0} x2={55} y2={0} stroke="#9cd38a" strokeWidth={1.2} />
                {[10, 20, 30, 40, 50].map(y => <g key={y}><line x1={-55} y1={y} x2={-51} y2={y} stroke="rgba(255,255,255,0.4)" strokeWidth={0.4} /><text x={-50} y={y + 1.4} fontSize={3.6} fill="rgba(255,255,255,0.55)">{y} km</text></g>)}
                <g clipPath="url(#sec)">
                  {solved3 && sec.lines.slice(0, nSats).map((l, i) => { const t: V2 = [-l.n[1], l.n[0]]; return <line key={i} x1={l.p[0] - t[0] * 90} y1={-(l.p[1] - t[1] * 90)} x2={l.p[0] + t[0] * 90} y2={-(l.p[1] + t[1] * 90)} stroke={['#7fe3d4', '#8fb6ff', '#ffc46b', '#ff9fb6'][i]} strokeWidth={0.8} opacity={0.9} /> })}
                </g>
                <circle cx={0} cy={0} r={1.8} fill="#7fe3d4" /><text x={2.5} y={-3} fontSize={4} fill="#7fe3d4">手机</text>
                {solved3 && <><circle cx={sec.p[0]} cy={-sec.p[1]} r={2} fill={fourDone ? '#ffe9a8' : '#ff8a7a'} /><text x={sec.p[0] + 3} y={-sec.p[1] + 1.5} fontSize={4} fill="#ffb4a8">{fourDone ? '' : '三颗星解出的点'}</text></>}
              </svg>
            </div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'b1'} onClick={phase === 'look' ? lookNext : phase === 'field' ? measure : solve3} disabled={busy || (phase === 'field' && measured) || (phase === 'space' && solved3)}>{phase === 'look' ? (look === 0 ? '看晶振' : '看原子钟') : phase === 'field' ? '量三个距离' : '用三颗星解'}</LabButton>
        <LabButton pulse={next === 'b2'} onClick={doSync} disabled={busy || phase !== 'field' || !grow.done}>对钟</LabButton>
        <LabButton pulse={next === 'b3'} onClick={add4} disabled={busy || !solved3 || fourDone}>加上第四颗星</LabButton>
      </>}
      extras={phase === 'field' && grow.done && !synced && !sync.busy ? (
        <Control label={`把钟往回拨（拖动）：${us2(guessS)} μs`}>
          <input type="range" min={0} max={1.5} step={0.01} value={dial ?? 0} aria-label="把钟往回拨多少微秒" onChange={e => setDial(+e.target.value)} onPointerUp={dialEnd} onKeyUp={dialEnd}
            className="h-11 w-56 cursor-pointer accent-[#35c7b3]" />
        </Control>
      ) : null}
    />
  )
}
