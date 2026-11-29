// 传染病和数学模型 · 第 6 课 把曲线压平：城西医院门前的广场，楼前立着一块大屏，画现有感染的曲线和一条“同时能照护 8000 人”的容量线。
// 四种情况各快进一次，读高峰、超过容量线的天数和累计；再把“口罩加少聚集”推迟到第 35 天才开始，和第 20 天开始的比一比。
import { useCallback, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, Screen, axes, dash, legend, line, note, text, type Draw } from './board'
import { HOSPITAL } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Crowd, type Who } from './people'
import { CAPACITY, DAYS6, EARLY_START, FLATS, LATE, daysOver, finalSize, flatParams, fmt, peak, r0, run, type FlatKey } from './physics'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place, SPOT } from './world'

const KEYS: FlatKey[] = ['none', 'mask', 'both', 'isolate']
const SHORT: Record<FlatKey, string> = { none: '不采取', mask: '戴口罩', both: '口罩加少聚集', isolate: '隔离' }
type Case = FlatKey | 'late' | 'early'
const P = (k: Case) => (k === 'late' ? flatParams('both', LATE) : k === 'early' ? flatParams('both', EARLY_START) : flatParams(k))
/** 六种情况的结果，进页面时算一次 */
const RES = Object.fromEntries((['none', 'mask', 'both', 'isolate', 'late', 'early'] as Case[]).map(k => {
  const t = run(P(k), DAYS6); return [k, { t, pk: peak(t), over: daysOver(t, CAPACITY), fin: finalSize(P(k)) }]
})) as Record<Case, { t: ReturnType<typeof run>; pk: ReturnType<typeof peak>; over: number; fin: number }>
const R0 = (k: FlatKey) => +r0(FLATS[k].c, FLATS[k].p, FLATS[k].D).toFixed(2)
const TASKS: Task[] = [
  { id: 'none', text: '不采取措施，快进到结束', note: '高峰 16101 人，有 22 天超过容量线' },
  { id: 'mask', text: '戴口罩（p 从 0.04 降到 0.03），再快进', note: 'R₀ = 1.5：高峰 6483 人、推到第 83 天，一天也没超过容量线' },
  { id: 'both', text: '口罩加少聚集（c 再从 10 降到 8）', note: 'R₀ = 1.2：高峰 1500 人、第 164 天；累计从 8.1 万降到约 3.16 万' },
  { id: 'isolate', text: '及早隔离（D 从 5 天缩到 2.5 天）', note: 'R₀ = 1：没有高峰' },
  { id: 'late', text: '口罩加少聚集，但第 35 天才开始', note: '高峰 5175 人；第 20 天就开始的话只有 1752 人' },
]
const fin = (k: Case) => (RES[k].pk.has ? fmt(RES[k].fin) : `约 ${fmt(Math.round(RES[k].fin / 100) * 100)}`)

export default function Lesson6() {
  const [m, setM] = useState<FlatKey>('none'), [late, setLate] = useState(false), [rec, setRec] = useState<Case[]>([])
  const T = useTasks('gewu:epidemic:6', TASKS)
  const RUN = useRun()
  const cs: Case = late && m === 'both' ? 'late' : m, Rz = RES[cs], d = Math.floor(RUN.v + 1e-6), ran = RUN.v >= DAYS6 - 1e-6, row = Rz.t[d]
  const choose = (k: FlatKey) => { if (RUN.running) return; setM(k); setLate(false); setWarn(null); RUN.set(0) }
  const go = () => { if (RUN.running || ran) return; RUN.go(DAYS6, 40) }
  const [warn, setWarn] = useState<string | null>(null)
  const toggleLate = () => { if (RUN.running) return; if (m !== 'both') { setWarn('先选“口罩加少聚集”'); return } setWarn(null); setLate(l => !l); RUN.set(0) }
  const task = T.current
  const record = () => { if (!ran || rec.includes(cs)) return; const n = [...rec, cs]; setRec(n); T.check(id => n.includes(id as Case)) }
  const resetAll = () => { setM('none'); setLate(false); setRec([]); setWarn(null); RUN.set(0); T.reset() }

  const { hint, nx }: { hint: string; nx: 'go' | 'rec' | 'm' | 'late' | null } = (() => {
    if (!task) return { hint: '传得慢一点，高峰就矮得多；措施开始得越早越管用。', nx: null }
    if (RUN.running) return { hint: '快进中…', nx: null }
    if (warn) return { hint: warn, nx: 'm' }
    const want: FlatKey = task.id === 'late' ? 'both' : task.id as FlatKey
    if (m !== want) return { hint: `把措施换成“${FLATS[want].name}”`, nx: 'm' }
    if (task.id === 'late' && !late) return { hint: '同样是口罩加少聚集，要是晚了呢？按“第 35 天才开始”', nx: 'late' }
    if (!ran) return { hint: task.id === 'late' ? '前 35 天什么也没做。按“快进到结束”' : m === 'none' ? '医院同时能照护 8000 人（示意）。先看不采取措施：按“快进到结束”' : `${FLATS[m].name}：按“快进到结束”`, nx: 'go' }
    const p = Rz.pk
    return { hint: p.has ? `高峰第 ${p.day} 天 ${fmt(p.I)} 人，超过容量线 ${Rz.over} 天。按“记录”` : '没有高峰，曲线几乎是平的。按“记录”', nx: 'rec' }
  })()

  const draw = useCallback<Draw>((g, W, Hh) => {
    const M = axes(g, { x: 10, y: 50, w: W - 20, h: Hh - 60, xr: [0, DAYS6], yr: [0, 18000], xStep: 20, yStep: 4000, xName: '天', yName: '现有感染/人', fs: 24 })
    for (const k of rec) if (k !== cs) line(g, M, RES[k].t.map(r => [r.day, r.I]), C.idle, { width: 3, alpha: 0.55 })
    const pts = Rz.t.slice(0, d + 1).map(r => [r.day, r.I] as [number, number])
    // 超过容量的部分涂成深红
    g.save(); g.fillStyle = 'rgba(200,30,30,0.55)'
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if (y0 > CAPACITY || y1 > CAPACITY) { g.beginPath(); g.moveTo(M.X(x0), M.Y(Math.max(CAPACITY, y0))); g.lineTo(M.X(x1), M.Y(Math.max(CAPACITY, y1))); g.lineTo(M.X(x1), M.Y(CAPACITY)); g.lineTo(M.X(x0), M.Y(CAPACITY)); g.fill() } }
    g.restore()
    dash(g, M, [0, CAPACITY], [DAYS6, CAPACITY], C.cap, 4); note(g, M, [DAYS6, CAPACITY], '同时能照护 8000 人（示意）', { color: C.cap, align: 'right', dy: -6, fs: 24 })
    if (cs === 'late') {
      line(g, M, RES.early.t.map(r => [r.day, r.I]), '#7fd0ff', { width: 4, dash: true })
      for (const [x, s, col] of [[EARLY_START, '第 20 天开始', '#7fd0ff'], [LATE, '第 35 天开始', C.I]] as [number, string, string][]) { dash(g, M, [x, 0], [x, 18000], col, 2.5); note(g, M, [x, 16500], s, { color: col, fs: 22 }) }
    }
    line(g, M, pts, C.I, { width: 7 })
    const over = daysOver(Rz.t.slice(0, d + 1), CAPACITY)
    if (over > 0) note(g, M, [Rz.pk.day, Math.min(17000, Rz.pk.I)], `超过容量 ${over} 天`, { color: '#ff8a7a', fs: 26 })
    legend(g, [[C.I, FLATS[m].name + (cs === 'late' ? '（第 35 天起）' : '')], ...(rec.length ? [[C.idle, '做过的']] as [string, string][] : [])], M.L + 20, 30, 24)
    text(g, `R₀ = ${R0(m)}`, W - 30, 30, { fs: 30, weight: 700, align: 'right', color: C.guide })
  }, [rec, cs, Rz, d, m])

  // 门诊前排队的人：同时要照护的人超过容量，队伍就排长
  const queue = useMemo<Who[]>(() => {
    const n = Math.round(Math.min(24, Math.max(0, row.I - CAPACITY) / 300)) + 4, zf = HOSPITAL.z - HOSPITAL.d / 2
    return Array.from({ length: n }, (_, i) => ({ p: [HOSPITAL.x - 2 + (i % 2) * 0.8 - Math.floor(i / 2) * 0.05, 0.05, zf - 4 - Math.floor(i / 2) * 0.85] as [number, number, number], ry: 0, k: (i * 5) % 8, s: 0.95 }))
  }, [Math.round(row.I / 300)])   // eslint-disable-line react-hooks/exhaustive-deps
  const labels: Label[] = [
    nameTag('nH', [HOSPITAL.x + 10, 21.5, HOSPITAL.z - HOSPITAL.d / 2], '医院'),
    { id: 'cap', at: [HOSPITAL.x, 24, HOSPITAL.z - HOSPITAL.d / 2], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>楼顶的牌子</small>同时能照护 8000 人（示意）</> },
  ]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="医院门前"
      stage={<Place at="s6" labels={labels} pop={{ I: row.I, R: row.R, V: 0 }}>
        <group position={[HOSPITAL.x + 18, 0.05, HOSPITAL.z - HOSPITAL.d / 2 - 22]} rotation-y={SPOT.s6.view[0]}><Screen w={13} h={6} lift={2.4} draw={draw} dep={draw} ppm={85} /></group>
        <Crowd people={queue} />
      </Place>}
      lesson={<LessonBlock no="6" title="把曲线压平" concept="传得慢一点，高峰就矮得多" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>切断传播途径：戴口罩、通风降低每次接触传上的概率 p，减少聚集减少每天接触的人数 c。控制传染源：及早发现、隔离，缩短能传给别人的天数 D。三样都让 R₀ = c × p × D 变小。</p>
          <p className="mt-2">曲线的高度是同一时间要照护的人数，曲线下面的面积是累计感染的人数。R₀ 变小，高峰变矮、推迟，累计感染也减少。</p>
          <p className="mt-2">措施开始得早晚差别很大：疫情涨得最快的时候，晚半个月，已经感染的人多了好几倍，高峰也就高得多。</p>
          <p className="mt-2 text-white/60">p 降到 0.03、c 降到 8、D 缩到 2.5 天和医院的容量 8000 人都是为了好算取的示意值，不代表任何措施的实际效果。</p>
        </>} />}
      finale={T.finale && <Finale kicker="五种情况都快进过了" title="把 R₀ 从 2 降到 1.5，高峰只剩四成" text="降到 1.2，不到一成，累计感染也从 8.1 万降到约 3.2 万。措施开始得越早越管用：同样是口罩加少聚集，第 35 天才开始，高峰 5175 人，差不多是第 20 天开始（1752 人）的三倍。" notes="容量线 8000 人是示意值；真实的医疗容量还要看感染者里需要住院的比例。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="R₀ = c × p × D" value={String(R0(m))} />
          <H>关键参数（{FLATS[m].name} · 示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="c" value={String(FLATS[m].c)} unit="人/天 · 接触" />
            <ParamTile symbol="p" value={String(FLATS[m].p)} unit="每次传上" />
            <ParamTile symbol="D" value={String(FLATS[m].D)} unit="天 · 传染期" />
          </div>
          <H>记下的数（高峰 · 超容量天数 · 累计）</H>
          <div className="flex flex-col gap-1.5">
            {(['none', 'mask', 'both', 'isolate', 'late'] as Case[]).map(k => <Row key={k} name={k === 'late' ? '第 35 天起' : SHORT[k as FlatKey]} on={k === cs} dim={!rec.includes(k)}
              value={rec.includes(k) ? `${RES[k].pk.has ? fmt(RES[k].pk.I) : '无高峰'} · ${RES[k].over} 天 · ${fin(k)}` : '—'} />)}
            {rec.includes('late') && <Row name="对照：第 20 天起" value={`高峰 ${fmt(RES.early.pk.I)}`} />}
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'go'} onClick={go} disabled={RUN.running || ran}>快进到结束</LabButton>
        <LabButton pulse={nx === 'late'} onClick={toggleLate} disabled={RUN.running}>{late && m === 'both' ? '改回第 0 天开始' : '第 35 天才开始'}</LabButton>
        <LabButton pulse={nx === 'rec'} onClick={record} disabled={!ran || rec.includes(cs)}>记录</LabButton>
      </>}
      extras={<Control label="措施"><Segmented label="措施" pulse={nx === 'm'} want={nx === 'm' ? (task?.id === 'late' ? 'both' : task?.id as FlatKey) : null} value={m} disabled={RUN.running} onChange={choose} options={KEYS.map(k => ({ value: k, label: SHORT[k] }))} /></Control>}
    />
  )
}
