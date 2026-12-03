// 地表形态的塑造 · 第 1 课 内力和外力：让地块每年抬 5 毫米，同时山越高被削得越快；过一段时间读一次山高。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ERODE, STEP, UPLIFT, balance, deposit, dissect, eroded, erosion, height, noErosion, reliefY } from './physics'
import { At, Pin } from './props'
import Spot from './stage'
import { VOICE } from './voice'

const H1 = height(STEP, 0, UPLIFT, ERODE), H2 = height(STEP, H1, UPLIFT, ERODE), H3 = height(STEP, H2, 0, ERODE)
const r10 = (n: number) => Math.round(n / 10) * 10
const TASKS: Task[] = [
  { id: 'a', text: '抬升 100 万年，读山的高度', note: `约 ${r10(H1)} m，不是 ${noErosion(UPLIFT, STEP)} m：一边抬，一边在削` },
  { id: 'b', text: '再抬升 100 万年', note: `约 ${r10(H2)} m，这一次只长了约 ${r10(H2 - H1)} m` },
  { id: 'c', text: '停止抬升，再过 100 万年', note: `山矮到约 ${r10(H3)} m：只剩外力在削` },
  { id: 'd', text: '重新开始，侵蚀加倍，过 300 万年', note: `山停在 ${balance(UPLIFT, 2 * ERODE)} m 附近，不再长高` },
  { id: 'e', text: '看一眼下游：削下来的泥沙去了哪里', note: '铺成了平原，又在河口堆出三角洲' },
]
interface Run { t: number; h: number; er: number; up: boolean; k: number; pts: [number, number][] }
const START: Run = { t: 0, h: 0, er: 0, up: true, k: 1, pts: [[0, 0]] }

/** 高度—时间曲线：横轴 0–300 万年，纵轴 0–5000 m */
function Curve({ run, old }: { run: Run; old: [number, number][] | null }) {
  const X = (t: number) => 34 + t / 3e6 * 236, Y = (h: number) => 128 - h / 5000 * 108, line = (p: [number, number][]) => p.map(([t, h], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(h).toFixed(1)}`).join('')
  const eq = run.up ? balance(UPLIFT, ERODE * run.k) : 0
  return (
    <svg viewBox="0 0 280 150" className="mt-2 w-full">
      {[0, 2500, 5000].map(h => <g key={h}><line x1={34} x2={270} y1={Y(h)} y2={Y(h)} stroke="rgb(255 255 255 / 0.14)" /><text x={30} y={Y(h) + 4} textAnchor="end" fontSize="11" fill="rgb(255 255 255 / 0.55)">{h}</text></g>)}
      {[1, 2, 3].map(t => <text key={t} x={X(t * 1e6)} y={144} textAnchor="middle" fontSize="11" fill="rgb(255 255 255 / 0.55)">{t}00</text>)}
      {eq > 0 && run.k > 1 && <line x1={34} x2={270} y1={Y(eq)} y2={Y(eq)} stroke="#ffe9a8" strokeDasharray="4 4" />}
      {old && <path d={line(old)} fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth={2} />}
      <path d={line(run.pts)} fill="none" stroke="#35c7b3" strokeWidth={2.6} />
      <circle cx={X(Math.min(run.t, 3e6))} cy={Y(run.h)} r={4} fill="#35c7b3" />
      <text x={36} y={12} fontSize="11" fill="rgb(255 255 255 / 0.55)">高度 / m</text><text x={270} y={124} textAnchor="end" fontSize="11" fill="rgb(255 255 255 / 0.55)">时间 / 万年</text>
    </svg>
  )
}

export default function Lesson1() {
  const [run, setRun] = useState<Run>(START)
  const [old, setOld] = useState<[number, number][] | null>(null)
  const [busy, setBusy] = useState(false)
  const [look, setLook] = useState(false)
  const raf = useRef(0)
  const T = useTasks('gewu:landform:1', TASKS)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  /** 过 100 万年：从现在的状态往后算，画面 3 秒走完 */
  const go = () => {
    if (busy) return
    setBusy(true); setLook(false)
    const s = run, u = s.up ? UPLIFT : 0, k = ERODE * s.k, t0 = performance.now()
    const frame = (now: number) => {
      const f = Math.min(1, (now - t0) / 3000), dt = f * STEP, h = height(dt, s.h, u, k)
      const r: Run = { ...s, t: s.t + dt, h, er: s.er + eroded(dt, s.h, u, k), pts: [...s.pts, ...Array.from({ length: Math.ceil(f * 24) }, (_, i) => { const q = Math.min(dt, (i + 1) / 24 * STEP); return [s.t + q, height(q, s.h, u, k)] as [number, number] })] }
      setRun(r)
      if (f < 1) { raf.current = requestAnimationFrame(frame); return }
      setBusy(false)
      T.check(id => s.k === 1 ? (id === 'a' && s.up && r.t === STEP) || (id === 'b' && s.up && r.t === 2 * STEP) || (id === 'c' && !s.up) : id === 'd' && r.t >= 3 * STEP)
    }
    raf.current = requestAnimationFrame(frame)
  }
  const toggleUp = () => setRun(r => ({ ...r, up: !r.up }))
  const double = () => { setOld(run.k === 1 && run.t ? run.pts : old); setRun({ ...START, k: 2 }); setLook(false) }
  const restart = (k: string) => { if (busy) return; if (k === 'x2') double(); else { setRun(START); setLook(false) } }
  const seeDelta = () => { if (busy) return; setLook(true); if (run.t > 0) T.check(id => id === 'e' && !!T.done.d) }
  const resetAll = () => { cancelAnimationFrame(raf.current); setBusy(false); setRun(START); setOld(null); setLook(false); T.reset() }
  const keys = useRef(seeDelta); keys.current = seeDelta
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'd' || e.key === 'D') keys.current() }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [])

  const task = T.current
  const { hint, next }: { hint: string; next: 'go' | 'up' | 'x2' | 'look' | null } = (() => {
    if (!task) return { hint: '都做完了。内力抬高，外力削低，两者同时进行。', next: null }
    if (busy) return { hint: '100 万年正在过去…', next: null }
    if (task.id === 'a') return run.t > 0 && run.k === 1 ? { hint: '先重做本课，从头开始', next: null } : { hint: '让地块抬升 100 万年，看山长到多高', next: 'go' }
    if (task.id === 'b') return run.up ? { hint: '每年抬 5 毫米，100 万年该是 5000 米，可山只有 3160 米。再过 100 万年', next: 'go' } : { hint: '先恢复抬升', next: 'up' }
    if (task.id === 'c') return run.up ? { hint: '现在让抬升停下来', next: 'up' } : { hint: '抬升停了，再过 100 万年', next: 'go' }
    if (task.id === 'd') return run.k === 1 ? { hint: '换一种气候：雨水更多，侵蚀加倍，从头再来', next: 'x2' } : { hint: run.t === 0 ? '抬升还是每年 5 毫米，过 100 万年' : run.t < 1.5 * STEP ? '接着过 100 万年' : '再过 100 万年，看它还长不长', next: 'go' }
    return { hint: '点一下河口的三角洲，看泥沙去了哪里', next: 'look' }
  })()

  const u = run.up ? UPLIFT * 1000 : 0, e = erosion(run.h, ERODE * run.k) * 1000, y = reliefY(run.h), ds = dissect(run.er), s = deposit(run.er)
  const peakY = y * 0.98 + 1
  const labels: Label[] = [
    { id: 'h', at: [-34, peakY + 2.5, -34], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>山高</small>约 {r10(run.h)} m</> },
    { id: 'in', at: [0, -12.6, 1], ax: 0.3, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: run.up ? 1 : 0.35 }, children: <><small>内力 · 抬升</small>{u.toFixed(0)} mm/年</> },
    { id: 'out', at: [-14, peakY * 0.45 + 4, -30], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: run.t > 0 ? 1 : 0 }, children: <><small>外力 · 侵蚀</small>{e.toFixed(1)} mm/年</> },
    { id: 'sand', at: [52, 2.6, -24], ax: 0.8, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: look ? 1 : 0 }, children: '这里的泥沙来自上游被侵蚀的山地' },
    { id: 'n1', at: [10, 2, -28], ax: 0.5, name: true, className: 'scene-name', children: '平原' }, { id: 'n2', at: [42, 1.6, -18], ax: 0.5, name: true, className: 'scene-name', children: '河口' }, { id: 'n3', at: [60, 1, -44], ax: 0.5, name: true, className: 'scene-name', children: '海' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="时间和内力"
      autoStep={() => { if (next !== 'look') return false; seeDelta(); return true }}
      stage={<Spot at="all" labels={labels} look={{ all: { w: [1, y * (1 - ds) * 1.15, y * (0.12 + ds * 0.88), s], ws: s > 0.02 ? [1 - s, s, 0, 0] : [1, 0, 0, 0], p: [0, 0, 0, busy ? 1 : 0.5] } }}>
        <At kind="all">
          {run.up && [-25, -13, -1].map(x => <ForceArrow key={x} tip={[x, -3.6, 0.6]} dir={[0, 1, 0]} len={9} thick={14} color="#ff8a3c" />)}
          {next === 'look' && <Pin at={[48, 0.3, -30]} h={3.4} pulse onClick={seeDelta} />}
          <mesh position={[46, 0.6, -32]} rotation-x={-Math.PI / 2} onClick={ev => { ev.stopPropagation(); seeDelta() }}><circleGeometry args={[20, 24]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </At>
      </Spot>}
      lesson={<LessonBlock no="1" title="内力和外力" concept="内力使地表高低不平，外力把它削高填低" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">内力作用</b>的能量来自地球内部，表现为地壳运动、岩浆活动、变质作用，使地表变得高低不平。</p>
          <p className="mt-2"><b className="text-white">外力作用</b>的能量主要来自太阳辐射，表现为风化、侵蚀、搬运、堆积，使地表趋于平坦。</p>
          <p className="mt-2">地表形态是两者共同作用的结果。喜马拉雅山现在还在抬升，华北平原是河流带来的泥沙铺成的。</p>
          <p className="mt-2 text-[13px] text-white/60">模型：每年削去高度的百万分之一（示意），山越高，削得越快。高低放大画了。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">内力抬高地表，外力削低地表，两者同时进行</p><p className="mt-1 text-[14px] text-white/70">山越高，被侵蚀得越快；抬升和侵蚀相等时，山的高度不再变。削下来的泥沙铺成平原和三角洲。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-end justify-between">
            <div><div className="text-[13px] text-white/60">山的高度（模型）</div><div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{r10(run.h)}<span className="ml-1 text-[15px] font-medium text-white/55">m</span></div></div>
            <div className="text-right"><div className="text-[13px] text-white/60">经过</div><div className="mt-1 text-[22px] font-bold tabular-nums">{Math.round(run.t / 1e4)}<span className="ml-1 text-[13px] font-medium text-white/55">万年</span></div></div>
          </div>
          <Curve run={run} old={old} />
          <h2 className="mt-3 text-[12.5px] text-white/55">这一刻谁快</h2>
          {([['抬升', u, '#ff9a4d'], ['侵蚀', e, '#7fc4ff']] as const).map(([n, v, c]) => (
            <div key={n} className="mt-2 flex items-center gap-2.5 text-[14px]"><span className="w-9 text-white/75">{n}</span><div className="h-3.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${Math.min(100, v / 5.2 * 100)}%`, background: c }} /></div><b className="w-[74px] text-right tabular-nums">{v.toFixed(1)}<span className="ml-1 text-[12px] font-normal text-white/55">mm/年</span></b></div>
          ))}
          <p className="mt-3 rounded-xl bg-white/8 px-3 py-2 text-[13.5px] leading-snug text-white/75">{run.up ? (u - e < 0.1 ? '两边一样快：山不再长高' : e < 0.05 ? '刚开始抬，还没有山可削' : '抬升比侵蚀快：山还在长') : '抬升停了，只剩侵蚀：山在变矮'}</p>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={go} disabled={busy || run.t >= 3 * STEP}>过 100 万年</LabButton>
        <LabButton pulse={next === 'up'} onClick={toggleUp} disabled={busy || run.t === 0}>{run.up ? '停止抬升' : '恢复抬升'}</LabButton>
      </>}
      extras={<Control label="侵蚀（换了从头开始）"><Segmented label="侵蚀" pulse={next === 'x2'} want={next === 'x2' ? 'x2' : null} disabled={busy} value={run.k === 1 ? 'x1' : 'x2'} onChange={restart} options={[{ value: 'x1', label: '平常' }, { value: 'x2', label: '加倍' }]} /></Control>}
    />
  )
}
