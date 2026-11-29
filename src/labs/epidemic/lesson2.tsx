// 传染病和数学模型 · 第 2 课 每天多两成：夜里站在河对岸的山顶观景台上，望得见全城的窗；栏杆旁的大屏上一天一根柱子画感染人数。
// 流行刚开始时周围几乎人人都是易感者，感染人数每天乘同一个数 q = 1 + β − γ。过 10 天、20 天、30 天读人数，换成对数坐标，再换三种 R₀。
import { useCallback, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, Screen, axes, bar, dash, legend, note, text, type Draw } from './board'
import { OVERLOOK, OVERLOOK_Y } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { G0, N, PATHOGENS, doublingDays, earlyOf, fmt, qOf, type PathKey } from './physics'
import { Big, Finale, H, Row, nameTag, useRun, valTag } from './ui'
import { VOICE } from './voice'
import { Place, SPOT } from './world'

const KEYS: PathKey[] = ['r2', 'r4', 'r1', 'rh']
const NAME: Record<PathKey, string> = { r2: 'R₀ = 2', r4: 'R₀ = 4', r1: 'R₀ = 1', rh: 'R₀ = 0.5' }
const MAXD: Record<PathKey, number> = { r2: 30, r4: 20, r1: 10, rh: 10 }
const TASKS: Task[] = [
  { id: 'r2', text: 'R₀ = 2：过 10 天、20 天、30 天，各记一次', note: '62、383、2374 人：每天乘 1.2，越涨越快' },
  { id: 'dbl', text: '读倍增时间', note: '约 3.8 天翻一倍。R₀ = 2 不是每天翻一倍' },
  { id: 'log', text: '把纵轴换成对数坐标', note: '每天乘同一个数，在对数坐标上就是一条斜的直线' },
  { id: 'r4', text: '换成 R₀ = 4，过 20 天再记一次', note: '每天乘 1.6，第 20 天算出 12 万人，超过了全城：这个算法只在刚开始时能用' },
  { id: 'low', text: '换成 R₀ = 1 和 R₀ = 0.5，各过 10 天', note: 'R₀ = 1 不增不减；R₀ = 0.5 越来越少：传不开' },
]
/** 屏：在观景台的西边，朝着镜头 */
const AZ = SPOT.s2.view[0], RIGHT: [number, number] = [Math.cos(AZ), -Math.sin(AZ)]
const FWD: [number, number] = [-Math.sin(AZ), -Math.cos(AZ)]
const SX = OVERLOOK.x + RIGHT[0] * 7 + FWD[0] * 9, SZ = OVERLOOK.z + RIGHT[1] * 7 + FWD[1] * 9

export default function Lesson2() {
  const [k, setK] = useState<PathKey>('r2'), [log, setLog] = useState(false)
  const [rows, setRows] = useState<{ k: PathKey; n: number }[]>([])
  const [ranLow, setRanLow] = useState<PathKey[]>([])
  const T = useTasks('gewu:epidemic:2', TASKS)
  const R = useRun(v => { if (k === 'r1' || k === 'rh') if (v >= 10) setRanLow(l => l.includes(k) ? l : [...l, k]) })
  const n = R.v, day = Math.floor(n + 1e-6), I = earlyOf(k, n), q = qOf(k)
  const has = (kk: PathKey, nn: number) => rows.some(r => r.k === kk && r.n === nn)
  const choose = (x: PathKey) => { if (R.running) return; setK(x); R.set(0) }
  const go = () => { if (R.running || day >= MAXD[k]) return; R.go(Math.min(MAXD[k], day + 10), 4) }
  const toggleLog = () => { setLog(l => !l); if (!log) T.check(id => id === 'log') }
  const task = T.current
  const record = () => {
    if (R.running) return
    if (task?.id === 'dbl') { T.check(id => id === 'dbl'); return }
    if (day === 0 || has(k, day)) return
    const r = [...rows, { k, n: day }]; setRows(r)
    T.check(id => id === 'r2' ? [10, 20, 30].every(d => r.some(x => x.k === 'r2' && x.n === d)) : id === 'r4' ? r.some(x => x.k === 'r4' && x.n === 20) : id === 'low' ? ranLow.includes('r1') && r.some(x => x.k === 'rh' && x.n === 10) : false)
  }
  const resetAll = () => { setK('r2'); setLog(false); setRows([]); setRanLow([]); R.set(0); T.reset() }

  const { hint, nx }: { hint: string; nx: 'go' | 'rec' | 'log' | 'k' | null } = (() => {
    if (!task) return { hint: '刚开始每天乘同一个数；可是易感的人会越来越少，它不会一直这样涨下去。', nx: null }
    if (R.running) return { hint: '一天一天往下推…', nx: null }
    if (task.id === 'r2') {
      if (k !== 'r2') return { hint: '把病原体换回“R₀ = 2”', nx: 'k' }
      if (day > 0 && !has('r2', day)) return { hint: `第 ${day} 天：${fmt(I)} 人。按“记录”`, nx: 'rec' }
      return day === 0 ? { hint: '城里来了 10 位感染者。按“再过 10 天”', nx: 'go' } : { hint: '再按“再过 10 天”', nx: 'go' }
    }
    if (task.id === 'dbl') return { hint: '人数每过约 3.8 天翻一倍。按“记录”，记下倍增时间', nx: 'rec' }
    if (task.id === 'log') return { hint: '柱子太陡，前 20 天几乎看不见。按“换成对数坐标”', nx: 'log' }
    if (task.id === 'r4') {
      if (k !== 'r4') return { hint: '换一种更容易传的病原体：选“R₀ = 4”', nx: 'k' }
      if (day < 20) return { hint: day === 0 ? 'R₀ = 4：每天乘 1.6。按“再过 10 天”' : '第 10 天已经 1100 人。再过 10 天', nx: 'go' }
      return { hint: '第 20 天算出 12 万人，比全城的人还多。按“记录”', nx: 'rec' }
    }
    if (!ranLow.includes('r1')) {
      if (k !== 'r1') return { hint: '把病原体换成“R₀ = 1”', nx: 'k' }
      return { hint: 'R₀ = 1：每天乘 1。按“再过 10 天”', nx: 'go' }
    }
    if (k !== 'rh') return { hint: '一直是 10 人，不增不减。再换成“R₀ = 0.5”', nx: 'k' }
    if (day < 10) return { hint: 'R₀ = 0.5：每天乘 0.9。按“再过 10 天”', nx: 'go' }
    return { hint: '第 10 天只剩约 3 人。按“记录”', nx: 'rec' }
  })()

  const draw = useCallback<Draw>((g, W, H) => {
    const top = k === 'r4' ? 130000 : k === 'r2' ? 2500 : 12
    const M = axes(g, log
      ? { x: 10, y: 40, w: W - 20, h: H - 50, xr: [0, 30], yr: [0, 5.2], xStep: 5, yStep: 1, xName: '天', yName: '现有感染/人（对数坐标）', log: true, fs: 24 }
      : { x: 10, y: 40, w: W - 20, h: H - 50, xr: [0, 30], yr: [0, top], xStep: 5, yStep: k === 'r4' ? 25000 : k === 'r2' ? 500 : 2, xName: '天', yName: '现有感染/人', fs: 24 })
    text(g, `${NAME[k]} · 每天乘 ${+q.toFixed(2)}`, W - 24, 34, { fs: 28, align: 'right', weight: 700, color: C.guide })
    const bw = (M.X(1) - M.X(0)) * 0.62
    for (let d = 0; d <= day; d++) {
      const v = Math.min(earlyOf(k, d), top * 1.04), y0 = log ? M.Y(1) : M.B, y1 = log ? M.Y(Math.max(1, v)) : M.Y(v)
      bar(g, M.X(d) - bw / 2, Math.min(y0, y1), bw, Math.abs(y0 - y1), earlyOf(k, d) > N ? '#ff8a5c' : C.I, d === day ? 1 : 0.82)
    }
    if (day >= 1) note(g, M, [day - 0.5, Math.min(earlyOf(k, day), top)], `×${+q.toFixed(2)}`, { align: 'center', dy: -12, fs: 24 })
    if (k === 'r4' || log) { dash(g, M, [0, N], [30, N], C.cap, 3); note(g, M, [30, N], day >= 20 && k === 'r4' ? '？　全城 10 万人' : '全城 10 万人', { color: C.cap, align: 'right', dy: -6, fs: 22 }) }
    legend(g, [[C.I, '每根柱子是一天']], M.L + 10, 34, 22)
  }, [k, log, day, q])

  const labels: Label[] = [
    valTag('city', [-20, 26, 0], '城里亮着的红窗', `${Math.min(1000, I / 100).toFixed(1)} 扇`, day > 0, true),
    nameTag('nCity', [-20, 21, 0], '一扇窗代表 100 人'),
    nameTag('nCdc', [52, 54, -150], '疾控中心'),
  ]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="观察"
      stage={<Place at="s2" night labels={labels} pop={{ I: Math.min(N, I), R: 0, V: 0 }}>
        <group position={[SX, OVERLOOK_Y, SZ]} rotation-y={AZ}><Screen w={6.4} h={3.6} lift={7} draw={draw} dep={draw} ppm={110} /></group>
      </Place>}
      lesson={<LessonBlock no="2" title="每天多两成" concept="刚开始，感染人数每天乘同一个数" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>疫情刚开始时，周围几乎人人都是易感者。每位感染者每天传上 β = c × p 个人，同时每天有 γ = 1/D 的感染者康复，所以感染人数每天乘 <b>q = 1 + β − γ</b>：I<sub>n</sub> = I<sub>0</sub> q<sup>n</sup>，是一个等比数列。</p>
          <p className="mt-2">翻一倍要的天数满足 q<sup>n</sup> = 2，n = lg 2 ÷ lg q。纵轴取对数后，lg I<sub>n</sub> = lg I<sub>0</sub> + n lg q，是一条直线，斜率是 lg q。</p>
          <p className="mt-2">R₀ 小于 1 时，q 小于 1，每位感染者平均传不到一个人，人数越来越少。</p>
          <p className="mt-2 text-white/60">病原体是虚构的，数都是示意值。这个算法把易感者当成一直是全城的人，只在刚开始时近似成立。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四种病原体都看过了" title="流行早期，感染人数是等比数列" text="公比 q = 1 + β − γ。R₀ 大于 1，q 大于 1，人数越涨越快，在对数坐标上是一条斜的直线；R₀ 小于 1，传不开。可是它不会一直这样涨下去：易感的人会越来越少。" notes="R₀ = 2 时每天只多两成，约 3.8 天才翻一倍；R₀ = 4 时约 1.5 天翻一倍。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula={<>I<sub>n</sub> = 10 × {+q.toFixed(2)}<sup>n</sup></>} value={fmt(I)} unit={`人 · 第 ${day} 天`} />
          <H>关键参数（{NAME[k]} · 示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="β" value={String(PATHOGENS[k].b)} unit="每天的传染率" />
            <ParamTile symbol="γ" value={String(G0)} unit="每天的康复率" />
            <ParamTile symbol="q" value={String(+q.toFixed(2))} unit="每天乘几" />
          </div>
          <Row name="倍增时间 lg 2 ÷ lg q" value={q > 1 ? `约 ${doublingDays(q).toFixed(1)} 天` : '不会翻倍'} on={task?.id === 'dbl'} />
          <H>记下的数</H>
          <div className="flex flex-col gap-1.5">
            {[10, 20, 30].map(d => <Row key={d} name={`R₀ = 2 · 第 ${d} 天`} dim={!has('r2', d)} value={has('r2', d) ? `${fmt(earlyOf('r2', d))} 人` : '—'} />)}
            <Row name="R₀ = 2 · 倍增时间" dim={!T.done.dbl} value={T.done.dbl ? `约 ${doublingDays(qOf('r2')).toFixed(1)} 天` : '—'} />
            <Row name="R₀ = 4 · 第 20 天" dim={!has('r4', 20)} value={has('r4', 20) ? `${fmt(earlyOf('r4', 20))} 人` : '—'} />
            <Row name="R₀ = 0.5 · 第 10 天" dim={!has('rh', 10)} value={has('rh', 10) ? `约 ${earlyOf('rh', 10).toFixed(1)} 人` : '—'} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'go'} onClick={go} disabled={R.running || day >= MAXD[k]}>再过 10 天</LabButton>
        <LabButton pulse={nx === 'log'} onClick={toggleLog}>{log ? '换回普通坐标' : '换成对数坐标'}</LabButton>
        <LabButton pulse={nx === 'rec'} onClick={record} disabled={R.running}>记录</LabButton>
      </>}
      extras={<Control label="病原体"><Segmented label="病原体" pulse={nx === 'k'} want={nx === 'k' ? (task?.id === 'r2' ? 'r2' : task?.id === 'r4' ? 'r4' : ranLow.includes('r1') ? 'rh' : 'r1') : null} value={k} disabled={R.running} onChange={choose} options={KEYS.map(x => ({ value: x, label: NAME[x] }))} /></Control>}
    />
  )
}
