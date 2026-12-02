// 气体和热力学定律 · 第 5 课 压强从哪里来（分子撞壁）：减压舱室里，把舱壁旁边一小块空间放大到看得见分子。
// 加压让分子数加倍，撞击亮点密了一倍；升温让分子整体变快，亮点更密也更亮，速率分布的峰向右移；盯住一个分子，它时快时慢。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CHAMBER, chamberPressure, histogram, hitRate, meanKinetic, numberDensity, shareAbove, speedDensity, speeds } from './physics'
import { CH, Chamber, SCREEN } from './station5'
import { Plot, num, p5, sci } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const N0 = 60          // 屏里起初画几个分子（示意）
const TASKS: Task[] = [
  { id: 'see', text: '看分子撞舱壁：记下压强和分子数密度', note: `1.0 × 10⁵ Pa，每立方米约 ${sci(numberDensity(CHAMBER.p, CHAMBER.T))} 个分子` },
  { id: 'press', text: '给舱加压，让分子数加倍：压强变成多少', note: '2.0 × 10⁵ Pa：分子密了一倍，撞击也密了一倍' },
  { id: 'heat', text: '把舱温升到 330 K：压强又变成多少，速率分布图的峰往哪边移', note: '2.2 × 10⁵ Pa：分子撞得更猛，峰向右移、变矮' },
  { id: 'track', text: '盯住一个分子：温度升高后，每个分子都变快了吗', note: '它时快时慢，不一定更快：温度说的是大量分子的平均' },
]

export default function Lesson5() {
  const [press, setPress] = useState(false)
  const [hot, setHot] = useState(false)
  const [track, setTrack] = useState(-1)
  const [ready, setReady] = useState(false)
  const T = useTasks('gewu:gas:5', TASKS)
  const kk = useSlide(press ? 2 : 1, 0.6), Tk = useSlide(hot ? CHAMBER.hot : CHAMBER.T, 18)
  const busy = Math.abs(kk - (press ? 2 : 1)) > 1e-3 || Math.abs(Tk - (hot ? CHAMBER.hot : CHAMBER.T)) > 1e-3
  const p = chamberPressure(kk, Tk), n = numberDensity(p, Tk), sp = speeds(Tk)
  const out = useRef<{ at: V3; v: number }>({ at: [SCREEN.x, SCREEN.y, SCREEN.z], v: 0 })
  const [v, setV] = useState(0)
  useEffect(() => { const t = setTimeout(() => { setReady(true); T.check(id => id === 'see') }, 2400); return () => clearTimeout(t) }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (track < 0) return; const i = setInterval(() => setV(out.current.v), 250); const t = setTimeout(() => T.check(id => id === 'track'), 4200); return () => { clearInterval(i); clearTimeout(t) } }, [track])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (busy) return; T.check(id => id === 'press' ? press : id === 'heat' ? press && hot : false) }, [busy])   // eslint-disable-line react-hooks/exhaustive-deps

  const doPress = () => { if (busy) return; setPress(x => !x) }
  const doHeat = () => { if (busy) return; setHot(x => !x) }
  const doTrack = () => setTrack(t => t < 0 ? 7 : -1)
  const resetAll = () => { setPress(false); setHot(false); setTrack(-1); T.reset(); setReady(false); setTimeout(() => { setReady(true); T.check(id => id === 'see') }, 2400) }
  useKeys({ up: doPress, space: doTrack })

  const task = T.current
  const { hint, next }: { hint: string; next: 'press' | 'heat' | 'track' | null } = (() => {
    if (!task) return { hint: '分子越密、撞得越猛，压强越大。温度说的是大量分子的平均。', next: null }
    if (!ready) return { hint: '看放大图：分子不停地撞上舱壁，每撞一下亮一下', next: null }
    if (busy) return { hint: press && kk < 2 ? '正在往舱里打气…' : '舱温在变…', next: null }
    if (task.id === 'press') return press ? { hint: '先把舱加压，让分子数加倍', next: 'press' } : { hint: '按“加压”：往舱里打气，让分子数加倍', next: 'press' }
    if (task.id === 'heat') return !press ? { hint: '先按“加压”，让分子数加倍', next: 'press' } : { hint: '按“升温到 330 K”：分子数不变，让它们动得更快', next: 'heat' }
    if (track < 0) return { hint: '按“盯住一个分子”（也可以在放大图里点一个小球），看它的速率', next: 'track' }
    return { hint: '盯住这个分子：它的速率时大时小…', next: null }
  })()

  const h = histogram(Tk), h0 = histogram(CHAMBER.T)
  const curve = (TT: number) => Array.from({ length: 50 }, (_, i) => { const x = i * 20; return [x, speedDensity(TT, x) * 100 * 100] as [number, number] })
  const labels: Label[] = [
    { id: 'p', at: [CH.x + 0.4, CH.y + CH.r + 0.2, CH.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>舱压 p</small>{p5(p)} × 10⁵ Pa</> },
    { id: 'T', at: [CH.x - 0.9, CH.y + CH.r + 0.2, CH.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>舱温</small>{num(Tk, 0)} K</> },
    { id: 'v', at: out.current.at, ax: 0, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: track >= 0 ? 1 : 0, marginLeft: 14 }, children: <><small>这个分子</small>{num(v, 0)} m/s</> },
    { id: 'nS', at: [SCREEN.x, SCREEN.y - SCREEN.h / 2 - 0.1, SCREEN.z + 0.15], ax: 0.5, name: true, className: 'scene-name', children: '舱壁旁边一小块空间的放大（示意）' },
    { id: 'nW', at: [SCREEN.x - SCREEN.w / 2 + 0.02, SCREEN.y + 0.3, SCREEN.z + 0.15], ax: 1, name: true, className: 'scene-name', children: '舱壁' },
    { id: 'nC', at: [CH.x - 1.2, CH.y - CH.r - 0.25, CH.z + 0.4], name: true, className: 'scene-name', children: '卧式减压舱（剖开）' },
  ]
  const rate = hitRate(kk, Tk)
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="减压舱"
      stage={<Place at="l5" cur="chamber" labels={labels}><Chamber n={Math.round(N0 * kk)} T={Tk} p={p / 1e5} track={track} out={out.current} onPick={i => setTrack(i)} /></Place>}
      lesson={<LessonBlock no="5" title="压强从哪里来" concept="压强是大量分子撞出来的" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>气体的压强是大量气体分子频繁地碰撞器壁产生的。单个分子撞一下是短暂的，大量分子不断地撞，就对器壁产生了持续、均匀的压力。</p>
          <p className="mt-3">压强的大小跟两个因素有关：分子的<b className="text-white">数密度</b>（单位体积里有多少个分子）和分子的<b className="text-white">平均动能</b>。温度是分子平均动能的标志，温度越高，分子的平均动能越大。</p>
          <p className="mt-3">气体分子的速率有大有小，呈“中间多、两头少”的分布；温度升高，速率大的分子所占的比例增大。这是大量分子的统计规律，对单个分子说不出它一定怎样。</p>
          <p className="mt-3 text-[13.5px] text-white/65">课本没有要求：面板上的数是按氮气分子算的。最概然速率 √(2RT/M)、方均根速率 √(3RT/M)、平均平动动能 (3/2)kT，分布按麦克斯韦速率分布；数密度 n = p/(kT)。放大图里小球的个数、大小、快慢都是示意。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">压强从哪里来，看清楚了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">分子越密、撞得越猛，压强越大</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">压缩气体是让分子变密，加热气体是让分子平均动能变大。温度升高，速率大的分子占的比例增大，但不是每个分子都变快：温度说的是大量分子的平均。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">舱内压强</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.p }}>{p5(p)}<span className="ml-1 text-[15px] font-medium text-white/55">× 10⁵ Pa</span></div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="n" value={sci(n).replace(' × ', '×')} unit="个/m³ · 数密度" />
            <ParamTile symbol="T" value={num(Tk, 0)} unit="K" />
            <ParamTile symbol="Ē" value={`${num(meanKinetic(Tk) * 1e21)}`} unit="× 10⁻²¹ J · 平均动能" />
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>每秒撞到舱壁的次数</span><span className="tabular-nums text-white/85">起初的 {num(rate, 1)} 倍</span></div>
            <div className="mt-1 h-2.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-[#ffe9a8] transition-[width]" style={{ width: `${rate / 2.2 * 100}%` }} /></div>
          </div>
          <p className="mt-4 text-[12.5px] text-white/55">速率分布（每 100 m/s 一格）{hot && <span className="ml-1 text-white/45">· 虚线是 300 K</span>}</p>
          <Plot h={160} x={[0, 1000]} y={[0, 25]} xTicks={[0, 200, 400, 600, 800, 1000]} yTicks={[0, 10, 20]} xLabel="v / (m/s)" yLabel="占比 / %"
            lines={[...(Tk > CHAMBER.T + 1 ? [{ pts: curve(CHAMBER.T), color: '#ffffff', dash: true, width: 1.2 }] : []), { pts: curve(Tk), color: COL.hot, width: 1.6 }]}>
            {(X, Y) => h.map((x, i) => <rect key={i} x={X(i * 100) + 1.5} y={Y(x)} width={X(100) - X(0) - 3} height={Y(0) - Y(x)} fill={COL.p} fillOpacity={0.55} />)}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[12px] text-white/55">
            <div><div className="text-[17px] font-semibold text-white tabular-nums">{num(sp.vp, 0)}</div>最概然速率 m/s</div>
            <div><div className="text-[17px] font-semibold text-white tabular-nums">{num(sp.vrms, 0)}</div>方均根速率 m/s</div>
            <div><div className="text-[17px] font-semibold text-white tabular-nums">{num(shareAbove(Tk, 600))}%</div>超过 600 m/s</div>
          </div>
          {hot && <p className="row-in mt-2 text-[12.5px] leading-relaxed text-white/60">300 K 时 0–100 m/s 占 {num(h0[0])}%，330 K 时占 {num(h[0])}%；超过 600 m/s 的从 {num(shareAbove(CHAMBER.T, 600))}% 增加到 {num(shareAbove(Tk, 600))}%。</p>}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'press'} onClick={doPress} disabled={busy}>{press ? '放气' : '加压'}</LabButton>
        <LabButton pulse={next === 'heat'} onClick={doHeat} disabled={busy}>{hot ? '降回 300 K' : '升温到 330 K'}</LabButton>
        <LabButton primary pulse={next === 'track'} onClick={doTrack}>{track >= 0 ? '不再盯着' : '盯住一个分子'}</LabButton>
      </>}
      extras={null}
    />
  )
}
